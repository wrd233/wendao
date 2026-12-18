// Actual headless game thunks, not mocked victories. The only substituted IO is an originally
// empty synthetic storage provider. The exact bytes written by saveNow are also saved to disk.
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {lab,h,storePath,storeHash} from './economy-lab.mjs';
const out=mkdtempSync(join(tmpdir(),'wendao-economy-integration-'));
const policyArg=process.argv[2]??'all';
const modes=policyArg==='all'?['existing','direct','encounter']: [policyArg];
const results=[];
for(const policy of modes){
  const folder=join(out,policy);mkdirSync(folder);
  // A distinct bundle, distinct Store module and isolated save per mode.
  delete globalThis.window;
  const mem=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)}});
  const e=await lab(policy,folder), time=e.fixtureTime;
  let now=time, turn=0;
  Date.now=()=>now;
  Math.random=e.seededRandom(1822);
  globalThis.window={};
  const get=e.store.getState;
  e.saveSession.load();
  const gold=e.parseSave(e.browserInputs().gold,time);
  assert(gold && gold.schemaVersion===21 && gold.ownedRelics.length===26);
  const fifth=e.parseSave(e.browserInputs()['tower-five'],time);assert(fifth && fifth.bestTowerWave===4);
  const head=e.queueCuratedPick(fifth,'sword',e.seededRandom(142922));
  const initial={...fifth,...head}; Object.assign(initial,e.queueCuratedPick(initial,'thunder'));
  const marks=[],digest=s=>({stones:s.spiritStones,essence:s.relicEssence,tokens:s.immortalSeekTokens,
    head:s.pendingCuratedPick?.optionIds??null,queue:s.queuedCuratedPicks,masters:s.lifeDefeatedMasters,
    frontier:s.bestTowerWave,relics:s.ownedRelics.length,gacha:s.gacha,stars:s.relicStars,
    herbs:s.herbs,pills:s.pills,dew:s.timeDew,pity:s.sweepRelicPity});
  const fixture=e.serializeSave(initial,now);writeFileSync(join(folder,'original-v21.json'),fixture);
  function load(raw) {
    const ok=get().importSaveBase64(e.encodeSave(raw));
    assert(ok!==false && get().saveStatus==='ready');
  }
  load(fixture);
  function record(label,before,source,details={}){
    const s=get(); s.saveNow();const raw=mem.get(e.SAVE_KEY);assert(raw);
    const file=join(folder,String(++turn).padStart(2,'0')+'-'+label+'.json');writeFileSync(file,raw);
    let reopened=e.parseSave(readFileSync(file,'utf8'),now);assert(reopened);
    const receipt=e.readLootReceipt(before,s,source);
    const snapshot=digest(s);assert.deepEqual(digest(reopened),snapshot,label+' V21 reader');
    load(readFileSync(file,'utf8'));assert.deepEqual(digest(get()),snapshot,label+' next Store after import');
    marks.push({label,before:digest(before),after:snapshot,earned:receipt.amounts,gear:receipt.newRelicIds,
      sha256:h(raw),...details});
  }
  function fight(id,pacts=[]){
    Math.random=e.seededRandom(71822+turn);
    const before=get();const duel=before.createMasterDuel(id,{},pacts);assert(duel);duel.setAssist(true);
    let ticks=0;while(!duel.getHud().result && ticks<36000){duel.step();ticks++;}
    const result=duel.getHud().result;assert.equal(result,'victory',id+' actual combat');
    duel.stop();record(id+'-'+(before.lifeDefeatedMasters.includes(id)?'repeat':'first'),before,{kind:'arena',masterId:id},
      {ticks,result,pacts,streakAfter:get().daoEvidence.arenaWinStreak});
  }
  function tower(floor){
    const setup=get().beginInk({form:'sword',stance:'A',auto:true},floor);assert(setup);assert(get().launchInk(setup));
    const before=get(),r=e.runInkDuel(setup);assert(r.won,'tower '+floor+' at this fixture');assert(before.settleInk(setup,r));
    assert(!get().settleInk(setup,r),'duplicate settlement');record('tower-'+floor,before,{kind:'tower',floor,won:true},{ticks:r.ticks});
  }
  // Attainable new frontiers; two queue entries pre-date this branch.
  tower(5);assert.equal(get().bestTowerWave,5);tower(6);fight('lu_qingsong');fight('lu_qingsong');
  assert.deepEqual(get().pendingCuratedPick,initial.pendingCuratedPick);
  assert.deepEqual(get().queuedCuratedPicks.slice(0,1),initial.queuedCuratedPicks);
  const old=get(),option=old.pendingCuratedPick.optionIds[0];
  assert(old.resolveCuratedPick(option)!==false);record('redeem-old',old,{kind:'curated',optionId:option});
  assert(get().imprintBestWave()!==false);get().saveNow();
  const before=get();now+=600000;get().resumeFromBackground(now-600000);
  record('offline-600s',before,{kind:'offline'},{elapsed:600});
  fight('tang_luoyi');
  fight('lu_qingsong',['no_ultimate']);fight('lu_qingsong',['no_ultimate']);
  const pact1=marks.at(-2),pact2=marks.at(-1);
  assert.equal(pact1.after.stones-pact1.before.stones,312);assert.equal(pact2.after.stones-pact2.before.stones,208);
  assert.deepEqual(pact2.before.head,pact2.after.head);assert.deepEqual(pact2.before.queue,pact2.after.queue);
  const protectedState=digest(get()),safe=mem.get(e.SAVE_KEY);
  assert.equal(get().importSaveBase64(e.encodeSave('{"schemaVersion":999}')),false);
  assert.equal(mem.get(e.SAVE_KEY),safe);assert.deepEqual(digest(get()),protectedState);
  // Switch the CODE back without rewinding the save. Any already-earned inventory remains in V21.
  // The same ordinary rematch must not pay the old box + the candidate's already-issued item.
  const rollbackFolder=join(folder,'original-code');mkdirSync(rollbackFolder);
  delete globalThis.window;
  const original=await lab('existing',rollbackFolder);
  globalThis.window={};
  const native=original.store.getState;assert.equal(native().importSaveBase64(original.encodeSave(safe)),false);
  assert.equal(native().saveStatus,'stale');assert.equal(mem.get(e.SAVE_KEY),safe);
  assert.equal(original.saveSession.load().saveStatus,'ready');
  assert(native().importSaveBase64(original.encodeSave(safe)));
  assert.deepEqual(digest(native()),protectedState);
  const d=native().createMasterDuel('lu_qingsong');assert(d);d.setAssist(true);
  for(let t=0;t<36000 && !d.getHud().result;t++)d.step();
  assert.equal(d.getHud().result,'victory');d.stop();
  assert.equal(native().spiritStones,protectedState.stones);
  assert.deepEqual(native().pendingCuratedPick?.optionIds??null,protectedState.head);
  assert.deepEqual(native().queuedCuratedPicks,protectedState.queue);
  // Renew in pristine original at its *own* timestamp, i.e. no unrelated offline earnings on import.
  now=time;assert(native().importSaveBase64(original.encodeSave(fixture)));
  assert.deepEqual(digest(native()),digest(initial));
  assert.equal(h(readFileSync(storePath)),storeHash);
  results.push({policy,fixture:'V21B constructed gold-core character, seeded to frontier 5; live victories and existing synthetic old queue',
    marks,restoredOriginalSha256:h(readFileSync(join(folder,'original-v21.json'))),sourceUnchanged:true,invalidImportUnchanged:true,oldCodeReopenedCandidateAndNoSecondBox:true});
}
writeFileSync(join(out,'integration.json'),JSON.stringify(results,null,2)+'\n');
console.log(JSON.stringify({out,modes:results.map(x=>({policy:x.policy,actions:x.marks.map(m=>({label:m.label,ticks:m.ticks,
  money:m.after.stones-m.before.stones,head:m.after.head?.length??0,queue:m.after.queue.length,
  essence:m.after.essence-m.before.essence})),restoredOriginalSha256:x.restoredOriginalSha256})),storeHash}));
