import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';import {readFileSync} from 'node:fs';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
const [bin,file]=process.argv.slice(2),raw=gunzipSync(readFileSync(file)).toString(),s0=JSON.parse(raw);let t=s0.lastSavedAt,r=17;Date.now=()=>t;Math.random=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/2**32);
const db=new Map(),storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};globalThis.localStorage=storage;globalThis.window={localStorage:storage,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})};
const g=await import(pathToFileURL(resolve(bin)));g.inkSynth.enabled=false;db.set(g.SAVE_KEY,raw);const loaded=g.saveSession.load();assert.equal(loaded.saveStatus,'ready');g.store.setState({...loaded.state,saveStatus:'ready',saveEpoch:g.store.getState().saveEpoch+1});
const get=g.store.getState,hub=g.forge28(g.store),api=g.createOriginalApi23(get);
// Fold the same earned pressure save through repeated legitimate sale, admission and native reload.
const rows=[],initial=[get().spiritStones,get().herbs.green_spirit_grass,get().relicEssence],
 disposed=new Set(),created=new Set();
for(let n=0;n<12;n++){
 let chosen,row,q,p;
 for(let cursor;;){
  const page=hub.read({view:'vault',...(cursor?{cursor}:{})});
  chosen=page.rows.find(x=>x.kind==='protect'&&x.facts.aspect>0&&page.rows.some(y=>y.kind==='release'&&y.objectId===x.objectId&&y.actions.some(a=>a.kind==='release'&&a.enabled)))?.objectId;
  if(chosen||!page.nextCursor)break;cursor=page.nextCursor;
 }
 assert(chosen&&!disposed.has(chosen),'distinct rare original required');
 q={view:'vault',objectId:chosen};p=hub.read(q);row=p.rows.find(o=>o.kind==='release'&&o.objectId===chosen);
 const a=row.actions.find(o=>o.kind==='release'),act={q,revision:p.revision,rowId:row.id,actionId:a.id},sibling=row.facts.replacement,
 before=[get().spiritStones,get().herbs.green_spirit_grass,get().relicEssence],serial=get().relicLifetime.smith.n;
 assert(chosen!==sibling&&get().relicLifetime.items.some(o=>o.id===sibling));
 assert((await hub.act({...act,confirmed:true})).ok&&get().relicLifetime.items.length===383);
 assert(!(await hub.act({...act,confirmed:true})).ok);
 const qp=api.previewOriginalAction23({type:'growth',action:{kind:'smith',species:'relic_wooden_sword',method:'field',keep:'all'}});assert(qp.ok);
 const accepted=api.commitOriginalAction23(qp.ticket,{deliberate:true});assert(accepted.ok);
 const uid=accepted.receipt.target;assert(uid!==chosen&&!created.has(uid));disposed.add(chosen);created.add(uid);
 const loaded=g.saveSession.load();assert.equal(loaded.saveStatus,'ready');g.store.setState({...loaded.state,saveStatus:'ready',saveEpoch:get().saveEpoch+1});
 const beforeRetry=g.serializeSave(get(),t);assert(!(await hub.act({...act,confirmed:true})).ok);const retry=api.commitOriginalAction23(qp.ticket,{deliberate:true});assert(!retry.ok||retry.duplicate);assert.equal(g.serializeSave(get(),t),beforeRetry);
 assert.equal(get().relicLifetime.items.length,384);assert.equal(get().relicLifetime.smith.n,serial+1);
 assert(get().relicLifetime.items.some(o=>o.id===sibling)&&get().relicLifetime.items.some(o=>o.id===uid)&&!get().relicLifetime.items.some(o=>o.id===chosen));
 const after=[get().spiritStones,get().herbs.green_spirit_grass,get().relicEssence];
 assert.deepEqual(after,[before[0]-40,before[1]-1,before[2]+row.facts.after]);
 rows.push({chosen,sibling,uid,before,after,serial:serial+1,afterReload:get().relicLifetime.items.length});
}
const final=[get().spiritStones,get().herbs.green_spirit_grass,get().relicEssence],delta=final.map((v,i)=>v-initial[i]);assert.deepEqual(delta,[-480,-12,24]);console.log(JSON.stringify({classification:'chosen-pressure-12-reloads-not-natural-incidence',seed:17,delta,rows}));
