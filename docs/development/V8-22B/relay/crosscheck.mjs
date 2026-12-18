// Independent, isolated V21 reviewer. Never reads player storage; pass the synthetic, witnessed archive exported by receipts/audit.mjs.
// Node 24; with repository npm ci. Writes nothing except stdout.
import {build} from 'esbuild'; import assert from 'node:assert/strict'; import {readFile} from 'node:fs/promises'; import {fileURLToPath} from 'node:url'; import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../../../../',import.meta.url));
const code=`
export * from './src/engine/itemProvenance';
export {listItemCatalog} from './src/engine/itemCatalog';
export {parseSave,createInitialState} from './src/engine/saveEngine';
export {inspectSettlement,isInspectionFor} from './src/engine/natalCraft/receipts';
export {useWorldStore as store} from './src/store/worldStore';
export {saveSession} from './src/store/saveSession';
export {seededRandom} from './src/utils/random';
export {REALMS} from './src/data/realms';
export {computeDerivedStats} from './src/engine/modifierEngine';
export {ABYSS_START as abyss} from './src/data/abyss';
export {runInkDuel} from './src/engine/towerInk';
`;
const {outputFiles}=await build({stdin:{contents:code,resolveDir:root},write:false,platform:'node',format:'esm',bundle:true,
 define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}});
const g=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const filename=process.argv[2]; if(!filename)throw Error('pass an exported synthetic trace');
const src=await readFile(filename),tr=JSON.parse(src);assert.equal(tr.format,'wendao-22b-item-ledger/1');assert.equal(tr.synthetic,true);
const cat=g.listItemCatalog(),counts={},catalogSet=new Set(cat.map(g.keyOf)); assert.equal(catalogSet.size,569);for(const r of cat)counts[r.kind]=(counts[r.kind]||0)+1;
const date=1790000000000; const hash=(s)=>createHash('sha256').update(s).digest('hex');
let genuineBridges=0,reboundRefused=0,checked=0,credited=0,absentWithoutWitness=0,unknownSource=0,sameStocks=0,nonPositiveCredits=0,allProbe=0;
const atlas=[],unique=new Set(),basis=new Map(),counter=[], wrongSources=[], sampleEdges={};
const memory=new Map();const storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,String(v)),removeItem:k=>memory.delete(k)};Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage});Object.defineProperty(globalThis,'window',{configurable:true,value:{localStorage:storage}});
const clock=Date.now,rng=Math.random;const reject=()=>{throw Error('pure reader consulted time/random');};
try{
for(const stream of tr.streams){
  const states=stream.snapshots.map(p=>{assert.equal(p.v21.schemaVersion,21); const s=g.parseSave(JSON.stringify(p.v21),p.v21.lastSavedAt);assert(s);return Object.assign(s,p.epoch===undefined?{}:{saveEpoch:p.epoch},p.status===undefined?{}:{saveStatus:p.status});});
  const scope={session:stream.scope,epoch:states[0].saveEpoch??0};
  const fixed=(work)=>{Date.now=reject;Math.random=reject;try{return work();}finally{Date.now=clock;Math.random=rng;}};
  const beforeRead=JSON.stringify(states);
  fixed(()=>{const out=g.readAllItemUses(states[0],{now:date});assert.equal(out.length,cat.length);
    for(let i=0;i<out.length;i++){const r=out[i];assert.deepEqual(r.requested,{kind:cat[i].kind,id:cat[i].id});assert.deepEqual(r.report,g.readItemUse(states[0],r.requested,{now:date}));assert.equal(r.report.recentSource,null);allProbe++;}
    if(stream===tr.streams[0]){
      const guarded=g.readAllItemUses(states[0],{now:date,saveStatus:'stale'});assert(guarded.every(x=>x.report.classification==='inspect-only' && !x.report.legalUses.length && !x.report.legalAcquisition.length && !x.report.prerequisites.some(p=>p.candidate)));
    }
  });
  for(const f of stream.frames){
    const b=states[f.before], a=states[f.after], ca={...scope,revision:f.seq},cb={...scope,revision:f.seq-1};
    fixed(()=>{
      const r=g.inspectSettlement(b,a,f.witness),nw=g.inspectSettlement(b,a);assert.notEqual(r.phase,'invalid');assert.equal(nw.source,'unknown');assert(nw.items.every(i=>i.basis==='unknown'));assert(nw.boxes.issued===null && nw.boxes.consumed===null);unknownSource+=nw.items.length;
      if(stream.scope==='choice-alias'&&f.id==='replace-head')sampleEdges.choice=r;
      if(stream.scope==='same-length-unwitnessed')sampleEdges.unknown={b,a,ca,cb};
      if(g.readSettlementUses){
       const u=g.readSettlementUses(b,a,nw,{before:cb,after:ca},f.id,{now:date});assert.equal(u.length,0,'unwitnessed snapshots cannot credit a source');
       const actual=g.readSettlementUses(b,a,r,{before:cb,after:ca},f.id,{now:date});genuineBridges+=actual.length;
       if(actual.length){
        const good={before:cb,after:ca},ctx={now:date};assert(g.isInspectionFor(r,b,a));
        const copy=structuredClone(r);assert.equal(g.readSettlementUses(b,a,copy,good,f.id,ctx).length,0);
        assert.equal(g.readSettlementUses(b,{...a},r,good,f.id,ctx).length,0);
        assert.equal(g.readSettlementUses(a,b,r,good,f.id,ctx).length,0);
        assert.equal(g.readSettlementUses(b,a,r,good,f.id,{...ctx,scope:{...ca,session:ca.session+'/changed'}}).length,0);
        assert(Object.isFrozen(r)&&Object.isFrozen(r.items)&&r.items.every(Object.isFrozen));reboundRefused+=4;
       }
      }
      const refs=r.items.map(i=>({kind:i.kind,id:i.id}));const ha=g.readItemBatch(a,refs,{now:date,scope:ca}),hb=g.readItemBatch(b,refs,{now:date,scope:cb});
      for(let i=0;i<refs.length;i++){const line=r.items[i],ref=refs[i],key=g.keyOf(ref);
        assert(catalogSet.has(key));unique.add(key);basis.set(line.basis,(basis.get(line.basis)||0)+1);
        const prev=hb[i].report,cur=ha[i].report; assert(cur && prev); assert.equal(cur.recentSource,null);absentWithoutWitness++;
        const qty=t=>line.mode==='true-holding'&&ref.kind==='relic'?Number(t.access.equip?.form==='true'):
          line.mode==='true-holding'&&ref.kind==='technique'?Number(t.access.presence==='held'&&!((t===cur?a:b).starterReplicaIds.includes(ref.id))):t.quantity;
        if(line.mode!=='training-only'){assert.equal(qty(cur)-qty(prev),line.delta,key+' '+stream.scope+' '+f.id);sameStocks++;}
        else assert.equal(line.delta,0);
        const o=g.observeCredit(ref,b,a,{before:cb,after:ca},{action:r.source,transaction:f.id,inspection:r,credited:refs});
        const bare=g.observeCredit(ref,b,a,{before:cb,after:ca},{action:r.source,transaction:f.id,credited:refs});if(bare && r.source==='unknown')counter.push({id:f.id,key,action:bare.action,returned:bare.origin});
        if(o && r.source!=='unknown'){
         const withObservation=g.readItemUse(a,ref,{now:date,scope:ca,credits:[o]});
         assert.equal(withObservation.recentSource.transaction,f.id);assert.equal(g.readItemUse(a,ref,{now:date,scope:{...ca,epoch:ca.epoch+1},credits:[o]}).recentSource,null);
         assert.equal(g.readItemUse(a,ref,{now:date,scope:cb,credits:[o]}).recentSource,null);
         assert.equal(g.readItemUse(a,ref,{now:date,scope:ca,credits:[o,{...o,transaction:'competing-observation'}]}).recentSource,null);credited++;
        }
        if(line.delta<=0){assert.equal(o,null);nonPositiveCredits++;}
        // A rejected interval must not become an actionable credit merely because the caller used a symbolic "unknown" action.
        if(r.source==='unknown') assert.equal(o,null);
        checked++;
      }atlas.push({scope:stream.scope,id:f.id,source:r.source,lines:refs.length});
    });
  }
  assert.equal(JSON.stringify(states),beforeRead,'queries changed the projected snapshots');
}
if(g.readSettlementUses && sampleEdges.choice && sampleEdges.unknown){
 const {b,a,ca,cb}=sampleEdges.unknown,ctx={now:date};
 const wrong=g.readSettlementUses(b,a,sampleEdges.choice,{before:cb,after:ca},'stale-unrelated-checked-receipt',ctx);
 wrongSources.push(...wrong.map(x=>({key:g.keyOf(x.requested),reportedAction:x.report?.recentSource?.action??null})));
}
const init=g.createInitialState(date,g.seededRandom(17));
const s={...init,realmIndex:g.REALMS.length-1,ascensionCount:1,unlockedSystems:[...g.REALMS.at(-1).unlocksSystems],bestTowerWave:g.abyss-1,towerPeakWave:g.abyss-1,abyssBestWave:0,qi:900000,spirit:900000};
const plan={form:'sword',stance:'A',auto:true};
Date.now=()=>date; Math.random=g.seededRandom(177);
memory.clear();g.saveSession.load();g.store.setState({...s,saveEpoch:12,saveStatus:'ready'});
const st=g.store.getState(); const setup=st.beginInk(plan,g.abyss);assert(setup,'native setup not available'); assert(st.launchInk(setup));
const began=g.store.getState(), duel=g.runInkDuel(setup);assert(began.settleInk(setup,duel));const end=g.store.getState();
const receipt=g.inspectSettlement(began,end,{kind:'tower',floor:g.abyss,won:duel.won});const herb={kind:'herb',id:'heaven_reed'},target=r=>r.kind===herb.kind&&r.id===herb.id;
const floorBranch={fixture:'constructed; beginInk → launchInk → runInkDuel → settleInk, no crafted loot or forged result',floor:g.abyss,won:duel.won,ticks:duel.ticks,
 before:{upper:began.ascensionCount,best:began.bestTowerWave,abyss:began.abyssBestWave,stock:began.herbs.heaven_reed??0,seen:began.discoveredCodex.includes('codex_herb_heaven_reed')},
 after:{best:end.bestTowerWave,abyss:end.abyssBestWave,stock:end.herbs.heaven_reed??0,seen:end.discoveredCodex.includes('codex_herb_heaven_reed')},
 provenance:g.readItemUse(end,herb,{now:date}).rules,receipt:receipt.items.filter(target)};
// Disable just the not-yet-discovered fallback. Real native RNG/drop code still executes; fingerprint control distinguishes a changed fight.
memory.clear();g.saveSession.load();g.store.setState({...s,discoveredCodex:[...s.discoveredCodex,'codex_herb_heaven_reed'],saveEpoch:12,saveStatus:'ready'});
const ctl=g.store.getState(),cs=ctl.beginInk(plan,g.abyss);assert(cs);assert(ctl.launchInk(cs));const cb=g.store.getState(),cd=g.runInkDuel(cs);assert(cb.settleInk(cs,cd));const ce=g.store.getState();
floorBranch.control={disabledFallback:'initial codex already discovered',sameSetup:setup.fingerprint===cs.fingerprint,won:cd.won,ticks:cd.ticks,sameDuel:JSON.stringify(cd)===JSON.stringify(duel),dropRates:[g.computeDerivedStats(began).dropRateMultiplier,g.computeDerivedStats(cb).dropRateMultiplier],stockBefore:cb.herbs.heaven_reed??0,stockAfter:ce.herbs.heaven_reed??0};
console.log(JSON.stringify({schema:'v822b-independent-acceptance-1',inputSha256:hash(src),streams:tr.streams.length,boundaries:atlas.length,counts,
 fullCatalogAcrossStreamBaselines:allProbe,receiptLinesCompared:checked,distinctReceiptIds:unique.size,quantitiesConcordant:sameStocks,
 checkedBridgePositiveRows:genuineBridges,copyReversalAndForeignSessionCasesRejected:reboundRefused,sourceNullWithoutExogenousCredit:absentWithoutWitness,linesUnknownWithoutWitness:unknownSource,validScopedPositiveAttributions:credited,nonpositiveCreditRejections:nonPositiveCredits,
 basis:Object.fromEntries(basis), unknownSymbolPassedToCredit:counter, misassociatedKnownReceiptOnKnownUnknown:wrongSources, firstAbyss:floorBranch, boundariesAudited:atlas},null,2));
if(process.argv.includes('--gate')){
 assert.equal(counter.length,0,'Bare unknown labels are not provenance');
 assert.equal(wrongSources.length,0,'An independently valid receipt for another boundary cannot confer provenance');
 assert.equal(floorBranch.won,true);assert.equal(floorBranch.receipt.length,1);assert.equal(floorBranch.receipt[0].basis,'net-only');
 assert.equal(checked,70);assert.equal(sameStocks,68);assert.equal(credited>0,true);assert.equal(genuineBridges,credited);assert(reboundRefused>0);
}
}finally{Date.now=clock;Math.random=rng;}
