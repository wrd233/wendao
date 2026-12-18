// Integration recheck. Feed only generated, local, synthetic checkpoint-*.json, NEVER a player's profile.
// The authoritative B quote is obtained from the source checkout at invocation, never hardcoded.
import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join,resolve,relative,isAbsolute,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
assert.equal(process.versions.node.split('.')[0],'24');
const root=fileURLToPath(new URL('../../../',import.meta.url));
const flag=k=>{const i=process.argv.indexOf(k);return i<0?null:process.argv[i+1];};
const parent=resolve(flag('--out-parent')??tmpdir()),rel=relative(root,parent);
assert(rel==='..'||rel.startsWith('../')||isAbsolute(rel),'evidence must be outside the checkout');
mkdirSync(parent,{recursive:true});const out=mkdtempSync(join(parent,'V8-24A-reachability-'));console.log('Evidence: '+out);
let dir=flag('--samples');if(!dir){dir=join(out,'synthetic');mkdirSync(dir);const r=spawnSync(process.execPath,['docs/development/V8-23A/life/runner.mjs','active','--life'],{
 cwd:root,env:{...process.env,JOURNEY_OUTPUT:dir,JOURNEY_SOURCE:root,JOURNEY_SEED:'17',JOURNEY_POLICY:'recommended',JOURNEY_RETURN_HOURS:'2'},encoding:'utf8',maxBuffer:8000000});
 assert.equal(r.status,0,r.stderr.slice(-700));}
const code=await build({stdin:{resolveDir:root,contents:`export {useWorldStore as store} from './src/store/worldStore';export {parseSave} from './src/engine/saveEngine';
export {previewOriginalAction23,cancelOriginalAction23,listOriginals23} from './src/store/natalCraft';export {stocks} from './src/data/natalCraft/lifetimeGrowth/templates';
export {readMaterialPursuit24} from './src/engine/firstJourney/materialPursuit';export {readMaterialStock24} from './src/engine/firstJourney/materialFlow';`},bundle:true,write:false,format:'esm',platform:'node',define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}});
let now=1790000000000;Date.now=()=>now;Math.random=()=>.5;const slots=new Map();
globalThis.window={matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})};
globalThis.localStorage={getItem:k=>slots.get(k)??null,setItem:(k,v)=>slots.set(k,v),removeItem:k=>slots.delete(k)};
const m=await import('data:text/javascript;base64,'+Buffer.from(code.outputFiles[0].contents).toString('base64')),docs=[];
for(const name of readdirSync(dir).filter(n=>/^checkpoint-[\w-]+\.json$/.test(n)).sort()){
 const c=JSON.parse(readFileSync(join(dir,name),'utf8'));
 assert(typeof c.bytes==='string'&&typeof c.seed==='number'&&Number.isSafeInteger(c.atMs)&&typeof c.policy==='string','not a generated replay checkpoint: '+name);
 docs.push({name,atMs:c.atMs,seed:c.seed,policy:c.policy,bytes:c.bytes});}
assert(docs.length>0,'no generated checkpoint-*.json');docs.sort((a,b)=>a.atMs-b.atMs);
const rows=[],bad=[],views=[];
function normalized(b){return {stones:b.stones,essence:b.essence,herbs:Object.entries(b.herbs??{}).filter(([,v])=>v).sort(([a],[b])=>a<b?-1:a>b?1:0)};}
for(const [index,c] of docs.entries()){
 const raw=JSON.parse(c.bytes);now=raw.lastSavedAt;const s=m.parseSave(c.bytes,now);assert(s);
 m.store.setState({...s,saveEpoch:index+1,saveStatus:'ready',soundEnabled:false});
 const live=m.store.getState(),held=m.listOriginals23();
 const commands=Object.entries(m.stocks).flatMap(([species,targets])=>targets.map(target=>({kind:'smith',method:'directed',keep:'all',species,target})))
  .concat(held.items.filter(o=>o.owner==='self'&&o.holder==='self'&&o.phase==='body').map(o=>({kind:'enhance',objectId:o.id})));
 const fields=m.readMaterialStock24(s);
 views.push({sample:c.name,atMs:c.atMs,seed:c.seed,realm:s.realmIndex,policy:c.policy,sourceHash:createHash('sha256').update(c.bytes).digest('hex'),stock:fields});
 for(const action of commands){
   const q=m.previewOriginalAction23({type:'growth',action}),p=m.readMaterialPursuit24(live,action);
   let reason=q.ok?null:q.reason,actual=null;
   if(q.ok){const w=q.preview.wallet;actual=normalized({stones:-w.stones,essence:-w.essence,herbs:Object.fromEntries(w.herbs.map(([k,v])=>[k,-v]))});m.cancelOriginalAction23(q.ticket);}
   // Busy/result overlays are realm-session decisions, not a material claim. Retain them in the report.
   const externallyBlocked=reason==='pending-choice'||reason==='battle-active'||reason==='save-not-ready';
   const mismatch=!externallyBlocked&&(p.ok!==q.ok||q.ok&&JSON.stringify(actual)!==JSON.stringify(normalized(p.bill)));
   const row={sample:c.name,atMs:c.atMs,kind:action.kind,key:action.kind==='smith'?action.species+':'+action.target:action.objectId,
    reachable:q.ok,why:reason,materialNext:p.next,bill:p.bill,nativeBill:actual,externallyBlocked,mismatch};
   rows.push(row);if(mismatch)bad.push(row);
 }
}
const firstObserved={},blockedReasons={};for(const row of rows){if(row.reachable&&!(row.kind+':'+row.key in firstObserved))firstObserved[row.kind+':'+row.key]={sample:row.sample,atMs:row.atMs,bill:row.nativeBill};
 if(!row.reachable)blockedReasons[row.why]=(blockedReasons[row.why]??0)+1;}
const result={format:1,samples:views.length,quotes:rows.length,ready:rows.filter(x=>x.reachable).length,external:rows.filter(x=>x.externallyBlocked).length,disagreements:bad.length,
 blockedReasons,firstObserved,notes:['At first observed saved instant only; not a wall-clock guarantee or the first possible millisecond.',
 'Stock is a balance; this file does not claim changes were production. Pair with material-transactions.json for gross source and sink classes.']};
for(const [f,p] of Object.entries({'reachability.json':result,'quotes.json':rows,'stocks.json':views}))writeFileSync(join(out,f),JSON.stringify(p)+'\n',{flag:'wx'});
console.log(JSON.stringify({samples:views.length,quotes:rows.length,ready:result.ready,disagreements:bad.length}));assert.equal(bad.length,0,JSON.stringify(bad.slice(0,2)));
