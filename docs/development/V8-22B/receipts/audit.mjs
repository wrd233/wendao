// Isolated, no service, no browser profile, no credentials. Run under Node 24 with the repository's lock installed.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { examples } from './samples.mjs';
const root=fileURLToPath(new URL('../../../../',import.meta.url));
const src=`
export * from './src/engine/natalCraft/receipts';
export { proveAbyssHerb } from './docs/development/V8-22B/receipts/abyss-proof';
export { createInitialState,parseSave,serializeSave,SAVE_KEY } from './src/engine/saveEngine';
export { useWorldStore as store } from './src/store/worldStore';
export { saveSession } from './src/store/saveSession';
export { CURATED_OPTION_MAP,queueCuratedPick,resolveCuratedPick } from './src/engine/curatedPickEngine';
export { previewCuratedPick } from './src/engine/treasurePreview';
export { collectRelics } from './src/engine/equipmentCollection';
export { seededRandom } from './src/utils/random';
export { REALMS } from './src/data/realms';
export { STORY_CHAPTERS } from './src/data/mainQuest';
export { runInkDuel } from './src/engine/towerInk';
export { calculateOfflineProgress } from './src/engine/offlineEngine';
export { advanceTowerAuto } from './src/engine/towerAutoEngine';
export { computeDerivedStats } from './src/engine/modifierEngine';
`;
const js=await build({stdin:{contents:src,resolveDir:root},write:false,bundle:true,format:'esm',platform:'node',
  define:{'process.env.NODE_ENV':'"production"'}});
const game=await import('data:text/javascript;base64,'+Buffer.from(js.outputFiles[0].contents).toString('base64'));
const format='wendao-22b-item-ledger/1';
function readV21(value){
  const raw=typeof value==='string'?value:JSON.stringify(value);
  let text=raw.trim();
  if(!text.startsWith('{'))text=Buffer.from(text,'base64').toString('utf8');
  const input=JSON.parse(text);
  if(input.schemaVersion!==21)throw Error('expected a V21 test save; no migration permitted');
  const parsed=game.parseSave(text,input.lastSavedAt);
  if(!parsed)throw Error('rejected by the actual V21 save reader');
  return parsed;
}
function fields(snapshot){
  const {v21,epoch,status}=snapshot;
  const s=readV21(v21);
  if (epoch!==undefined)s.saveEpoch=epoch;
  if (status!==undefined)s.saveStatus=status;
  return s;
}
function decodeFile(input){
  assert.equal(input.format,format);
  assert.ok(Array.isArray(input.streams) && input.streams.length>0);
  // File references are indices into this document only. No paths, expressions, dispatches or commands from the file.
  return input.streams.map(({scope,snapshots,frames})=>{
    const states=snapshots.map(fields);
    return frames.map(f=>{
      assert.ok(Number.isSafeInteger(f.before) && f.before>=0 && f.before<states.length);
      assert.ok(Number.isSafeInteger(f.after) && f.after>=0 && f.after<states.length);
      return {...f,scope,before:states[f.before],after:states[f.after]};
    });
  });
}
function externalize(streams){
  return {format,base:'619534ce44add5ab9bba6cecfd4fa71db82fb5f4',synthetic:true,
    streams:streams.map(frames=>{
      const snapshots=[],keys=new WeakMap();
      const ref=s=>{
        const v21=JSON.parse(game.serializeSave(s,1790000000000));
        assert.ok(readV21(v21));const snap={v21,epoch:s.saveEpoch,status:s.saveStatus};
        // An actual old-floor re-fight can leave the exact same JSON. A caller must preserve both observations, not hash them into one.
        const key=s;if(keys.has(key))return keys.get(key);
        const i=snapshots.length;snapshots.push(snap);keys.set(key,i);return i;
      };
      return {scope:frames[0].scope,snapshots,frames:frames.map(({scope:_ignored,before,after,...f})=>({...f,before:ref(before),after:ref(after)}))};
    })};
}
function run(streams){
  const results=streams.map(frames=>{
    const r=game.auditReceiptChain(frames);
    return {scope:frames[0]?.scope??null,ok:r.ok,applied:r.applied,replayed:r.replayed,issues:r.issues,unproven:r.unproven,
      balance:r.pending,transactions:r.entries};
  });
  return {format,ok:results.every(x=>x.ok),boundaries:results.reduce((n,s)=>n+s.applied,0),results};
}
const args=process.argv.slice(2);
try{
  let result;
  if(args[0]==='--abyss' && args.length===1){
    const mem=new Map(),storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)};
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage});
    Object.defineProperty(globalThis,'window',{configurable:true,value:{localStorage:storage}});
    Date.now=()=>1790000000000;
    result=game.proveAbyssHerb(()=>{Math.random=game.seededRandom(177);mem.clear();game.saveSession.load();});
  }else if(args[0]==='--trace' && args.length===2){
    result=run(decodeFile(JSON.parse(await fs.readFile(args[1],'utf8'))));
  }else if(args[0]==='--saves' && args.length>=3){
    const states=await Promise.all(args.slice(1).map(async p=>readV21(await fs.readFile(p,'utf8'))));
    result=run([states.slice(1).map((after,i)=>({scope:'unwitnessed-file-sequence',seq:i+1,id:'snapshot-'+(i+1),
      before:states[i],after,witness:{kind:'unknown'}}))]);
  }else if(args[0]==='--demo' && (args.length===1 || args.length===3 && args[1]==='--export')){
    const {streams,checks}=await examples(game);
    const exchange=externalize(streams);
    const live=run(streams), reloaded=run(decodeFile(exchange));
    assert.ok(live.ok,JSON.stringify(live.results.flatMap(s=>s.issues)));
    assert.ok(reloaded.ok,JSON.stringify(reloaded.results.flatMap(s=>s.issues)));
    assert.deepEqual(reloaded,live,'external V21 + observer metadata must reproduce the direct receipts');
    if(args[1]==='--export'){
      await fs.mkdir(args[2],{recursive:true});
      await fs.writeFile(path.join(args[2],'v21-witnessed-streams.json'),JSON.stringify(exchange)+'\n');
      const index=exchange.streams.find(x=>x.scope==='same-length-unwitnessed');
      await fs.writeFile(path.join(args[2],'v21-before.json'),JSON.stringify(index.snapshots[0].v21)+'\n');
      await fs.writeFile(path.join(args[2],'v21-after.json'),JSON.stringify(index.snapshots.at(-1).v21)+'\n');
      // A real repeat visit had identical economic snapshots. A renamed second notification still cannot settle its bout twice.
      const revisit=structuredClone(exchange.streams.find(x=>x.scope==='tower-leg-and-exit'));
      revisit.scope='negative-double-credit';revisit.frames=revisit.frames.slice(0,12);
      revisit.frames.push({...revisit.frames.at(-1),seq:13,id:'different-name-same-settled-bout'});
      const lost=structuredClone(exchange.streams.find(x=>x.scope==='choice-alias'));
      lost.scope='negative-missing-frame';lost.frames.splice(1,1);
      const invented=structuredClone(exchange.streams.find(x=>x.scope==='same-length-unwitnessed'));
      invented.scope='negative-invented-source';invented.frames[0].reported={source:'arena',issued:1};
      const negatives={format,synthetic:true,streams:[revisit,lost,invented]};
      const checked=run(decodeFile(negatives));
      assert.deepEqual(checked.results.map(s=>s.issues[0].reason),[
        'second-credit-for-same-observed-event','missing-or-out-of-order-boundary','consumer-claimed-missing-or-misattributed-result']);
      await fs.writeFile(path.join(args[2],'should-reject.json'),JSON.stringify(negatives)+'\n');
    }
    result={...reloaded,checks};
  }else throw Error('usage: --abyss | --demo [--export NEW_DIRECTORY] | --trace TRACE.json | --saves PREVIOUS.json NEXT.json [MORE.json ...]');
  process.stdout.write(JSON.stringify(result,null,2)+'\n');if(!result.ok)process.exitCode=2;
}catch(e){process.stderr.write('Receipt audit: '+e.message+'\n');process.exitCode=2;}
