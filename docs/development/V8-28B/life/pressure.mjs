import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {gzipSync,gunzipSync} from 'node:zlib';import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';import {capSeeds,wood} from './design.mjs';
const [binary,inDir,output,version,sraw]=process.argv.slice(2),seed=Number(sraw);assert(capSeeds.includes(seed)&&['base','candidate'].includes(version));const out=resolve(output);mkdirSync(out,{recursive:true});
const raw=gunzipSync(readFileSync(join(inDir,seed+'-old','day-1.v21.json.gz'))).toString(),s0=JSON.parse(raw),sha=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');
let now=s0.lastSavedAt,rng=seed;Date.now=()=>now;Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
let disk=new Map();const storage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)};globalThis.localStorage=storage;globalThis.window={localStorage:storage,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})};const g=await import(pathToFileURL(resolve(binary)));g.inkSynth.enabled=false;const get=g.store.getState;
disk.set(g.SAVE_KEY,raw);const loaded=g.saveSession.load();assert.equal(loaded.saveStatus,'ready');g.store.setState({...loaded.state,saveEpoch:get().saveEpoch+1,saveStatus:'ready'});rng=seed;
if(get().tribulationResult)get().dismissTribulationResult();if(get().realmCelebration)get().dismissRealmCelebration();if(get().ascensionResult)get().dismissAscensionResult();
const api=g.createOriginalApi23(get),book=()=>get().relicLifetime??g.readLifetime(get()),start=book().items.length,records=[];
const req={type:'growth',action:{kind:'smith',species:'relic_wooden_sword',method:'field',keep:'all'}};
assert(get().spiritStones>40000&&get().herbs.green_spirit_grass>=384,'lawfully earned funding needed');
const ledger=s=>[s.spiritStones,s.herbs.green_spirit_grass,s.relicEssence,(s.relicLifetime??g.readLifetime(s)).items.length,s.relicLifetime?.smith?.n??0];
const initial=ledger(get());function buy(){const s=get(),old=ledger(s),q=api.previewOriginalAction23(req);assert(q.ok,'paid quote '+q.reason);const accepted=api.commitOriginalAction23(q.ticket,{deliberate:true});assert(accepted.ok);
 const fresh=ledger(get()),o=book().items.find(x=>x.id===accepted.receipt.target);assert(o&&o.source==='smith:field:'+fresh[4]);assert.deepEqual(fresh,[old[0]-40,old[1]-1,old[2],old[3]+1,old[4]+1]);
 const after=get(),again=api.commitOriginalAction23(q.ticket,{deliberate:true});assert(again.ok&&again.duplicate&&get()===after);records.push([o.id,o.source,o.innate,o.aspect27??0,old,fresh]);}
while(book().items.length<384)buy();assert.equal(records.length,384-start);
const full=g.serializeSave(get(),now);writeFileSync(join(out,'full.v21.json.gz'),gzipSync(full,{level:5}));const atm=ledger(get()),limited=api.previewOriginalAction23(req);assert(!limited.ok&&limited.reason==='collection-full'&&sha(full)===sha(g.serializeSave(get(),now)));
const f=new Map(),sibling=o=>[o.species,o.form,o.aspect27??0,o.innate].join('/');for(const o of book().items)if(o.phase==='body'&&o.owner==='self'&&o.holder==='self'&&o.source.startsWith('smith:field:')){const k=sibling(o);(f.get(k)??f.set(k,[]).get(k)).push(o)}
const groups=[...f.values()].filter(a=>a.length>=2).sort((a,b)=>Number((b[0].aspect27??0)>0)-Number((a[0].aspect27??0)>0)||(b[0].aspect27??0)-(a[0].aspect27??0)||a[0].id.localeCompare(b[0].id));
const chosen=groups[0][0],other=groups[0][1];assert(chosen&&chosen.id!==other.id&&chosen.id!==wood);
const def=g.readOriginalProtection27(get(),chosen.id);assert(def.ok);
const outcome={release:false,regain:false,selected:chosen.id,other:other.id,identity:sibling(chosen),legacyAllows:def.reclaim.allowed};let preReplacement=null;
if(version==='candidate'){
 const hub=g.forge28(g.store),q={view:'vault',objectId:chosen.id};const prepared=()=>{const view=hub.read(q),row=view.rows.find(x=>x.kind==='release'&&x.objectId===chosen.id),action=row?.actions.find(a=>a.kind==='release');assert(action?.enabled,'chosen item not releasable: '+JSON.stringify(row));return {request:{q,revision:view.revision,rowId:row.id,actionId:action.id},row}};
 const {request,row}=prepared();preReplacement=row.facts.replacement;const refused=await hub.act({...request,confirmed:false});assert(!refused.ok&&sha(full)===sha(g.serializeSave(get(),now)),'no release without consent');
 const r=await hub.act({...request,confirmed:true});assert(r.ok&&r.objectId===chosen.id,'actual release '+JSON.stringify(r));assert(!book().items.some(x=>x.id===chosen.id)&&book().items.some(x=>x.id===other.id));
 const first=ledger(get()),retry=await hub.act({...request,confirmed:true});assert(!retry.ok&&JSON.stringify(ledger(get()))===JSON.stringify(first));
 assert.equal(first[3],383);assert(first[2]>=atm[2]&&first[2]-atm[2]===row.facts.after);buy();const last=records.at(-1),restored=ledger(get());assert.equal(restored[3],384);assert.notEqual(last[0],chosen.id);assert(book().items.some(o=>o.id===other.id));
 const archived=g.serializeSave(get(),now);const read=g.parseSave(archived,now);assert(read&&g.readLifetime(read).items.length===384);
 Object.assign(outcome,{release:true,regain:true,retry:retry.reason,replacement:preReplacement,rebate:first[2]-atm[2],newId:last[0],after:restored,endSHA:sha(archived)});writeFileSync(join(out,'restored.v21.json.gz'),gzipSync(archived,{level:5}));
} else {
 const bad=api.previewOriginalAction23({type:'growth',action:{kind:'reclaim',objectId:chosen.id}});assert(!bad.ok&&sha(full)===sha(g.serializeSave(get(),now)));Object.assign(outcome,{refusal:bad.reason,after:ledger(get())})
}
const result={protocol:1,version,seed,classification:'pressure-fork-grown-from-day1-old-not-natural-incidence',from:sha(raw),start:initial,atCap:atm,atCapSHA:sha(full),locked:limited.reason,records,outcome};writeFileSync(join(out,'pressure.json.gz'),gzipSync(JSON.stringify(result)));console.log(JSON.stringify({seed,version,presses:records.length,uid:chosen.id,regain:outcome.regain,bytes:Buffer.byteLength(full)}));
