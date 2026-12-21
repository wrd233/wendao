/** Relative to this tracked verifier; no developer checkout or user save. Node 24. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {dirname,join,resolve,relative,isAbsolute} from 'node:path';
import {mkdtemp,mkdir,readFile,writeFile,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
const here=dirname(fileURLToPath(import.meta.url)),repo=resolve(here,'../../../..'),observed=join(here,'observed');
const [mode='quick',directory,...rest]=process.argv.slice(2);
assert(process.versions.node.startsWith('24.')&&!rest.length&&['quick','--full','--check','--negative'].includes(mode),
 'Node 24: verify.mjs [--full [NEW_EXTERNAL_DIR] | --check [RAW_DIR] | --negative]');
assert(!directory||isAbsolute(directory));const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const species=['relic_venom_gourd','relic_earth_seal','relic_jiuxiao_armor','relic_water_mirror'],floors=[23,26,29,31];
const dist=(s)=>[0,1,2].map(v=>s.filter(x=>x===v).length);
const parse=(dir,n)=>readFile(join(dir,n+'.json'),'utf8').then(JSON.parse);
function checkWorlds(w){
 assert.equal(w.worlds.length,64,'world-count');assert.deepEqual(w.worlds.map(x=>x.seed),Array.from({length:64},(_,i)=>i+1),'seed-order');
 assert.equal(new Set(w.worlds.map(x=>x.key)).size,64,'duplicated-world-key');assert.equal(new Set(w.worlds.map(x=>JSON.stringify(x.terrain))).size,64,'duplicated-terrain');
 const all=w.worlds.flatMap(w=>{assert.equal(w.receipts.length,4,'receipt-count');
  for(const [i,r] of w.receipts.entries())assert(r.species===species[i]&&r.f===floors[i]&&r.source.includes(':recover27-'+r.species+':')&&r.id,'native-source');
  assert.equal(w.outcomeFingerprint,digest(w.receipts.map(r=>[r.f,r.aspect,r.ticks])),'outcome-fingerprint');
  return w.receipts.map(r=>r.aspect);
 });
 assert.deepEqual(dist(all),[203,44,9],'recovery-distribution');
 const distinct=new Set(w.worlds.map(w=>w.outcomeFingerprint)).size;assert.equal(distinct,16,'trace-count, not world-count');
 assert.equal(w.worlds.filter(w=>w.receipts.every(r=>!r.aspect)).length,27,'all-ordinary');
 assert.deepEqual(w.summary,{worlds:64,distinctTerrain:64,distinctWorldKeys:64,distinctOutcomeTraces:16,receipts:256,
  aspects:[203,44,9],allPlain:27,receiptHash:digest(w.worlds)},'summary-rebuilt');
 assert.equal(w.summary.receiptHash,'a954644844488975360b0b76806e3b1ded87266e0c836b1d71fa57e853c3abde','frozen-first-run');
}
function checkEconomy(e,w){
 assert.equal(e.worlds.length,64,'paired-count');let plain=0,after=0;const natural=[],paid=[];
 for(const [i,x] of e.worlds.entries()){
  assert(x.seed===i+1&&x.world===w.worlds[i].key,'paired-world');
  const [control,hunt]=x.arm;assert(control.tracked===false&&hunt.tracked===true,'blind-arm-label');
  assert.equal(control.stoneSpend,0,'control-no-material');assert.equal(hunt.stoneSpend,160,'paid-budget');
  assert.equal(control.walletBeforeForge,hunt.walletBeforeForge,'equal-prior-wallet');assert.equal(hunt.receipts.length,4);
  const opened=hunt.receipts.map((v,j)=>{
   const n=w.worlds[i].receipts[j],c=control.receipts[j];assert.equal(v.k,n.species,'paired-species');
   assert.equal(v.origin,n.source,'paired-origin');assert.equal(v.mark,n.aspect,'no-relabeled-rarity');
   assert.equal(v.uid,c.uid,'preserved-uid');assert.equal(c.origin,v.origin,'no-control-substitute');
   assert.equal(c.ticks,v.ticks,'same-fight');assert.equal(v.mark,c.mark,'no-control-reroll');
   assert(c.forge.ok===false&&v.forge.ok===true&&v.forge.id!==v.uid&&v.forge.source==='smith:field:'+(j+1),'real-paid-issuance');
   natural.push(v.mark);paid.push(v.forge.mark);return [v.mark,v.forge.mark];});
  if(opened.every(([n])=>!n))plain++;if(opened.flat().every(n=>!n))after++;
 }
 const sum={worlds:64,distinctWorldKeys:64,natural:dist(natural),paid:dist(paid),both:dist([...natural,...paid]),
  noNaturalVariant:plain,noVariantAfterPaidKit:after,controlCouldForge:0,pairedActualBoutCount:640,optionalRecoveredOriginals:256,additionalPaidOriginals:256};
 assert.deepEqual(sum,e.summary,'recomputed-budgets-and-rarities');
 assert.deepEqual(sum.paid,[196,48,12],'native-paid-law');assert(plain===27&&after===10,'all-ordinary-tail');
 assert.equal(digest(e.worlds),e.digest,'paired-receipt-digest');
}
function checkField(f){
 const payouts=f.king.map(({chosen:c,ignored:i})=>{assert.equal(c.enemy,'玄鳞妖蟒','named-enemy');
  assert(c.firstPaid&&c.won&&i.won&&c.ticks===i.ticks&&c.bouts===1,'one-accepted-real-win');assert.deepEqual(c.receipts,i.receipts,'same-physical-receipts');
  return c.delta-i.delta;});
 assert.deepEqual(payouts,[1,2,3],'verified-skill-reward');
 assert(f.king[0].chosen.inputs===0&&f.king[0].chosen.injuries===0&&f.king[1].chosen.injuries>0&&f.king[2].chosen.inputs>0&&!f.king[2].chosen.injuries,'manual-only-superiority');
 const {failed,failAgain,control,rescued}=f.comeback;assert(!failed.won&&!failAgain.won&&failAgain.herbs===0&&rescued.won&&control.won,'retry-needs-success');
 assert(rescued.uid===control.uid&&rescued.herbs-control.herbs===1+rescued.skill&&!rescued.nextEligible,'retry-accepted');
 const {ordinary:o,optional:z}=f.reunion;assert(o.f===29&&z.f===29&&o.id===z.id&&o.origin===z.origin&&z.origin.includes(':recover27-relic_jiuxiao_armor:'),'dated-reunion');
 assert(z.aspect===o.aspect&&z.material-o.material===1&&z.again==='entitlement-exhausted','one-reunion');
 const g=f.nativeForge;assert(g.species==='relic_jiuxiao_armor'&&g.id!==z.id&&g.origin==='smith:field:1'&&g.material==='crimson_ginseng'&&g.units===-1&&g.stonesDelta===-40,'native-armor-terms');
 assert(f.patrol.before===225&&f.patrol.remaining===0&&f.patrol.stockBefore===1&&f.patrol.stockAfter===2&&f.patrol.again==='kit-already-stocked','patrol-receipt');
 assert.equal(f.negative.length,15,'missing-negative');assert.equal(new Set(f.negative).size,15,'duplicate-negative');
 assert.equal(f.sources.families.length,7);assert.equal(new Set(f.sources.families.map(k=>k.blank)).size,6,'blank-count');
}
function checkManual(m){
 assert.equal(m.inputSHA,'66f02796b6aa9d7072f690cbb656657a4ae6ed7db290e908484598bc6cb0cee2','not-the-native-day14-archive');
 const [auto,toggle,manual]=m.matched;
 for(const r of [auto,toggle])assert(r.won&&!r.manual&&r.ticks===1338&&r.real.length===0&&r.material===0,'unqualified-replay-no-prize');
 assert(auto.inputs.length===0&&toggle.inputs.length===1&&toggle.inputs[0].input.type==='mode','mode-alone-is-not-native-input');
 assert(manual.won&&manual.manual&&manual.ticks===1938&&manual.material===2&&manual.inputs.some(e=>e.input.type==='dash'),'qualified-native-manual-replay');
 assert.deepEqual(manual.real,[['r28','tower:5:1:1:tower:5:king:0']],'verified-new-original-in-current-life');
 assert(manual.priorPhase==='absent'&&m.archivedR2StillAbsent&&m.repeatMinted===0,'old-uid-not-returned-or-reissued');
 assert(m.frontier.manual===false&&m.frontier.source.includes(':frontier:'),'untouched-auto-frontier');
 assert.deepEqual(m.rejected,{ok:false,reason:'manual-input-required'},'read-before-bout');
}
async function check(dir){
 const [w,e,f,m]=await Promise.all(['worlds','economy','fields','manual-reunion'].map(n=>parse(dir,n)));checkWorlds(w);checkEconomy(e,w);checkField(f);checkManual(m);
 return {worldKeyCount:w.summary.distinctWorldKeys,traces:w.summary.distinctOutcomeTraces,baseline:w.summary.aspects,additional:e.summary.paid,
  ordinaryWorlds:[e.summary.noNaturalVariant,e.summary.noVariantAfterPaidKit],skill:f.king.map(x=>x.chosen.delta-x.ignored.delta),negative:f.negative.length};
}
const run=(file,output)=>execFileSync(process.execPath,[join(here,file+'.mjs'),output],{cwd:repo,stdio:'inherit',env:process.env});
if(mode==='--check')console.log('CHECK',JSON.stringify(await check(directory??observed)));
else if(mode==='--negative'){
 // Each mutation must fail for the named semantic reason, not an unrelated hash or missing module.
 const [w,e,f,m]=await Promise.all(['worlds','economy','fields','manual-reunion'].map(n=>parse(observed,n)));
 await check(observed);
 const dir=await mkdtemp(join(tmpdir(),'wendao-v828-hunt-negative-'));
 const cases=[
  ['duplicated-world-key',w,x=>{x.worlds[1].key=x.worlds[0].key},checkWorlds],
  ['native-source',w,x=>{x.worlds[0].receipts[0].source='unverified'},checkWorlds],
  ['paid-budget',e,x=>{x.worlds[0].arm[1].stoneSpend=0},x=>checkEconomy(x,w)],
  ['no-relabeled-rarity',e,x=>{const r=x.worlds[0].arm[1].receipts[0];r.mark=(r.mark+1)%3},x=>checkEconomy(x,w)],
  ['verified-skill-reward',f,x=>{x.king[0].chosen.delta+=2},checkField],
  ['native-armor-terms',f,x=>{x.nativeForge.material='green_spirit_grass'},checkField],
  ['patrol-receipt',f,x=>{x.patrol.remaining=225},checkField],
  ['retry-needs-success',f,x=>{x.comeback.failAgain.herbs=1},checkField],
  ['unqualified-replay-no-prize',m,x=>{x.matched[1].material=2},checkManual],
 ];
 for(const [cause,source,mutate,verify] of cases){const c=structuredClone(source);mutate(c);const out=join(dir,cause+'.json');await writeFile(out,JSON.stringify(c));
  const broken=JSON.parse(await readFile(out,'utf8'));assert.throws(()=>verify(broken),new RegExp(cause));}
 console.log('NEGATIVE',JSON.stringify(cases.map(([k])=>k)));
}else{
 const dir=directory?resolve(directory):await mkdtemp(join(tmpdir(),'wendao-v828-hunt-'+mode+'-'));
 if(directory){assert(relative(repo,dir).startsWith('..'),'external directory required');await mkdir(dir,{recursive:true});assert.equal((await readdir(dir)).length,0,'use empty directory');}
 run('field-proof',join(dir,'fields.json'));checkField(await parse(dir,'fields'));
 run('manual-reunion',join(dir,'manual-reunion.json'));checkManual(await parse(dir,'manual-reunion'));
 if(mode==='--full'){run('recovery-sample',join(dir,'worlds.json'));run('field-economy',join(dir,'economy.json'));console.log('FULL',JSON.stringify(await check(dir)),dir);}
 else console.log('QUICK','accepted native encounters; evidence',dir);
}
