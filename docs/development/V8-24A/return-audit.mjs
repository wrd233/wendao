// No writes into the repository. --out refuses to overwrite evidence.
// Exit codes: 0 = all fixed expectations; nonzero names the failed assertion.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp,rm,writeFile,readFile } from 'node:fs/promises';
import { resolve,join } from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here=fileURLToPath(new URL('.',import.meta.url)),tmp=await mkdtemp(join(tmpdir(),'v824-return-'));
const file=join(tmp,'probe.cjs'),flag=k=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:null;
const inject=flag('--inject'), modeList=['rich','eco','still'], seeds=[17,42,73];
if (inject && !['old-box','offline-double'].includes(inject))throw Error('return.unknown-negative');
const root=resolve(here,'../../..');
const hash=x=>createHash('sha256').update(x).digest('hex');
const compatible=(expected,actual,prefix)=>{
  const diff=Object.keys(expected).filter(k=>{
    const a=expected[k],b=actual[k];
    return typeof a==='number'&&typeof b==='number'?Math.abs(a-b)>1e-7+1e-12*Math.max(Math.abs(a),Math.abs(b)):
      JSON.stringify(a)!==JSON.stringify(b);
  });assert.deepEqual(diff,[],prefix);
};
const store=new Map();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:k=>store.get(k)??null,setItem:(k,v)=>{store.set(k,v);},removeItem:k=>store.delete(k)}});
async function clock(which,checkout) {
  const code=(await readFile(join(here,'return-clock.ts'),'utf8')).replaceAll('../../../src/',resolve(checkout,'src')+'/');
  const outfile=join(tmp,'clock-'+which+'.cjs');
  await build({stdin:{contents:code,resolveDir:checkout,loader:'ts'},outfile,platform:'node',target:'node24',format:'cjs',bundle:true,
    define:{'process.env.NODE_ENV':'"production"','import.meta.env.DEV':'false'}});
  const {probeRollback}=createRequire(import.meta.url)(outfile);
  return ['autosave','spend'].map(path=>probeRollback(path));
}
try {
  await build({entryPoints:[join(here,'return-probe.ts')],outfile:file,bundle:true,format:'cjs',platform:'node',target:'node24',
    define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}});
  const p=createRequire(import.meta.url)(file),rows=[],matrix=[];
  for(const seed of seeds)for(const mode of modeList) {
    const row=p.runContinuity(seed,mode,inject),base='return.'+seed+'.'+mode;
    assert.equal(row.mode,mode,base+'.devicePreference');
    assert.equal(row.reportedNewChoices,0,'return.choice.addedDuringAbsence');
    assert.deepEqual(row.observed.before.choice,row.observed.after.choice,base+'.oldChoice.order');
    assert.equal(row.observed.before.choice.count,2,base+'.oldChoice.stock');
    assert.equal(row.observed.queuePreserved,true,base+'.oldChoice.order');
    assert.equal(row.observed.before.longevity.count,2,base+'.oldChest.stock');
    assert.equal(row.observed.longevityAdded,0,base+'.oldChest.earned');
    assert.equal(row.after,row.diskRaw,base+'.savedBytes');
    assert.equal(row.savedBackupMatches,true,base+'.previousSaveUntouched');
    assert.deepEqual(row.once,row.repeat,'return.duplicate.window');
    assert.equal(hash(row.repeatRaw),hash(row.after),base+'.duplicate.windowBytes');
    assert.equal(row.receiptDuration.elapsed,28800,base+'.duration');
    assert.deepEqual(row.observed.whenLeft.dao,'gear_soul',base+'.savedIntent');
    assert.deepEqual(row.recommendation,{kind:'dao',id:'gear_soul'},base+'.oneChoice');
    assert.equal(row.quiet,null,base+'.quiet');
    assert.equal(row.oldChoiceRedeemed,true,base+'.oldChoice.redeemed');
    assert.equal(row.staleTicket,'stale-choice',base+'.oldChoice.duplicate');
    assert.equal(row.afterRedemption.choice.count,1,base+'.oldChoice.remaining');
    assert.deepEqual(row.postChest.atReturn,row.observed,base+'.frozen');
    assert.equal(row.openedOldChest,1,base+'.oldChest.redeemed');
    assert.equal(row.postChest.transactions.length,1,base+'.separateTransaction');
    assert.equal(row.afterReload.status,'current-only',base+'.newEpoch');
    assert.equal(row.afterReload.atReturn,null,base+'.noInventedReceipt');
    assert.equal(row.afterReload.tracking.dao,'gear_soul',base+'.choiceSurvivesV21');
    assert.deepEqual(row.afterReload.rights,row.postChest.current,base+'.rightsSurviveV21');
    const eq=p.parity(seed,mode);
    compatible(eq.whole,eq.online,base+'.online');compatible(eq.whole,eq.sliced,base+'.slicedV21');
    if(mode!=='rich')compatible(matrix.find(r=>r.seed===seed&&r.mode==='rich').whole,eq.whole,base+'.power');
    rows.push({...row,beforeSHA:hash(row.before),afterSHA:hash(row.after)});
    matrix.push(eq);
  }
  const newcomers=seeds.map(p.runNewcomerNight);
  for(const r of newcomers){
    assert(r.bouts.every(b=>b.won),'return.newcomer.natural');
    assert.deepEqual(r.bouts.at(-1).newItemIds,['relic_silk_sword'],'return.newcomer.actual-drop');
    assert.equal(r.failure.won,false,'return.newcomer.fifth-loss');
    assert.equal(r.failure.requested,5,'return.newcomer.frontier');
    const leaveWeapon=r.choice==='keep-silk'?'relic_silk_sword':'relic_wooden_sword';
    assert.deepEqual(r.remembered.tower.equipped,[leaveWeapon],'return.newcomer.honoured-weapon');
    assert.equal(r.remembered.tower.requested,5,'return.newcomer.remembered-fifth');
    assert.equal(r.afterReload.tower.requested,5,'return.newcomer.restored-fifth');
    assert.deepEqual(r.afterReload.tower.equipped,[leaveWeapon],'return.newcomer.restored-weapon');
    assert.equal(r.elapsed,28800,'return.newcomer.eight-hours');
    assert.equal(r.gearCost,0,'return.newcomer.free-to-keep');
    assert.equal(r.hasHistoricalWindow,false,'return.newcomer.no-fake-old-receipt');
    assert.equal(r.manualVictoriesDuringAbsence,null,'return.newcomer.untouched');
    assert.equal(r.next.won,true,'return.newcomer.real-rematch');
  }
  const twins=p.twoOriginalsOvernight();
  assert.deepEqual(twins.costs,{stones:24,grass:2},'return.twins.nativePayment');
  assert.equal(new Set(twins.items.map(x=>x.id)).size,3,'return.twins.distinct-originals');
  assert(twins.items.filter(x=>x.id===twins.first||x.id===twins.second).every(x=>x.phase==='body'),'return.twins.owned');
  assert.equal(twins.departed.weapon,twins.second,'return.twins.left-carrying-second');
  assert.equal(twins.frozen.weapon,twins.second,'return.twins.frozen-original');
  assert.equal(twins.afterSwap.weapon,twins.first,'return.twins.switched-to-first');
  assert.equal(twins.reloaded.weapon,twins.first,'return.twins.specific-original-survives');
  const finalClock=await clock('final',root);
  let baselineClock=null;
  if(flag('--baseline')){
    const base=resolve(flag('--baseline'));
    assert.equal(execFileSync('git',['-C',base,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),
      '4ca73f8ef74a70dbdc642601342ebc9c16c48a4a','return.baseline.sha');
    baselineClock=await clock('base',base);
    for(const row of baselineClock){
      assert.equal(row.keptOriginal,false,'return.baseline.reproduced');
      assert.ok(row.repeatStoneDelta>0&&row.repeatSweepDelta>0,'return.baseline.double-paid');
    }
  }
  for(const row of finalClock){
    assert.equal(row.keptOriginal,true,'return.clock.keptReceipt');
    assert.deepEqual(row.atCorrection,row.late,'return.clock.noDuplicate');
  }
  if(flag('--out'))await writeFile(resolve(flag('--out')),JSON.stringify({schema:1,kind:'synthetic Store; no personal data',seeds,modeList,rows,matrix,newcomers,twins,finalClock,baselineClock})+'\n',{flag:'wx'});
  console.log(JSON.stringify({verified:true,seeds,profiles:modeList,windows:rows.length,
    parity:matrix.map(r=>({seed:r.seed,mode:r.mode,slices:r.cuts.length,stones:r.whole.stones,pills:r.whole.pills})),
    newcomers:newcomers.map(r=>({seed:r.seed,failTicks:r.failure.ticks,beforeNight:r.choice,winTicks:r.next.ticks})),
    clock:finalClock.map(r=>({path:r.path,duplicateStones:r.repeatStoneDelta,duplicateSweeps:r.repeatSweepDelta})),
    baselineDuplicates:baselineClock?.map(r=>[r.repeatStoneDelta,r.repeatSweepDelta]),
    distinctRights:{choiceStock:2,choiceEarned:0,longevityStock:2,longevityEarned:0,openedAfterReturn:1},
    tracked:rows[0].recommendation,stale:rows[0].staleTicket,scope:'fixed 8-hour window and two synthetic preparations'}));
} finally {await rm(tmp,{recursive:true,force:true});Reflect.deleteProperty(globalThis,'localStorage');}
